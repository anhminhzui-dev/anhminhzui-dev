"""Mitral valve review | Minh Vo. Run in Blender's Text Editor on the supplied model."""
import bpy
import blf
import gpu
from bpy_extras.view3d_utils import location_3d_to_region_2d
from gpu_extras.batch import batch_for_shader
from mathutils import Vector

bl_info = {"name": "Mitral valve review", "author": "Minh Vo", "version": (1, 0, 0),
           "blender": (5, 2, 0), "category": "Animation", "location": "3D View > Sidebar > Valve"}
LABEL = "Valve review / "
TABLE = "Valve review.csv"
PARTS = ("Fit | anterior", "Fit | posterior")
# Same model coordinates and vertex order as lesson-blood/scene.py. First sheet, row 0, tip 60.
ROWS, COLS = 55, 61
TOL = 0.0002  # mm, numerical coincidence in this mesh only
CLOSED = 0.0001
HANDLE = None
CACHE = {}


def tips(scene, graph):
    positions = []
    for name in PARTS:
        obj = scene.objects.get(name)
        if obj is None or obj.type != 'MESH':
            raise ValueError("Missing leaflet: " + name)
        mesh = obj.evaluated_get(graph)
        vertices = mesh.data.vertices
        if len(vertices) != 2 * ROWS * COLS:
            raise ValueError("Leaflet topology changed")
        positions.append(mesh.matrix_world @ vertices[COLS - 1].co)
    return positions


def measure(scene, graph):
    a, b = tips(scene, graph)
    gap = b.x - a.x
    if gap < -TOL:
        raise ValueError("Crossed tips at frame %d" % scene.frame_current)
    if gap < CLOSED:
        # Coincident tips alone can be misleading. Check the entire fitted contact strip.
        left, right = (scene.objects[n].evaluated_get(graph) for n in PARTS)
        for row in range(ROWS):
            for j in range(row * COLS + 45, (row + 1) * COLS):
                p = left.matrix_world @ left.data.vertices[j].co
                q = right.matrix_world @ right.data.vertices[j].co
                if max(abs(x) for x in p - q) >= TOL:
                    raise ValueError("Contact strip differs at frame %d" % scene.frame_current)
        gap = 0.0
    return gap


def scan(context):
    scene = context.scene
    if scene.unit_settings.system != 'METRIC' or abs(scene.unit_settings.scale_length - .001) > 1e-9:
        raise ValueError("This scene must use millimetres")
    old = scene.frame_current, scene.frame_subframe
    values = {}
    try:
        for frame in range(scene.frame_start, scene.frame_end + 1):
            scene.frame_set(frame)
            values[frame] = measure(scene, context.evaluated_depsgraph_get())
    finally:
        scene.frame_set(old[0], subframe=old[1])
    peak = max(values, key=values.get)
    contact = next((f for f in values if f > peak and values[f] == 0), None)
    if values[peak] <= 0 or contact is None:
        raise ValueError("The range needs opening followed by contact")
    return values, {"Widest": peak, "Last open": contact - 1, "Contact": contact}


def current(scene):
    return CACHE.get(scene.as_pointer())


class VALVE_OT_scan(bpy.types.Operator):
    bl_idname = "valve.scan"
    bl_label = "Scan animation"
    bl_description = "Measure evaluated leaflets, mark the timeline and write a CSV text block"
    bl_options = {'REGISTER'}
    def execute(self, context):
        scene = context.scene
        table = bpy.data.texts.get(TABLE)
        if table is not None and (table.filepath or not table.get("valve_output")):
            self.report({'ERROR'}, "A different CSV already has this name")
            return {'CANCELLED'}
        CACHE.pop(scene.as_pointer(), None)
        for marker in list(scene.timeline_markers):
            if marker.name.startswith(LABEL):
                scene.timeline_markers.remove(marker)
        if table is not None:
            table.clear()
        try:
            values, jumps = scan(context)
        except ValueError as e:
            self.report({'ERROR'}, str(e))
            return {'CANCELLED'}
        for label, frame in jumps.items():
            scene.timeline_markers.new(LABEL + label, frame=frame)
        if table is None:
            table = bpy.data.texts.new(TABLE)
        table["valve_output"] = True
        table.write("frame,tip_x_gap_mm\n" + "".join(f"{f},{gap:.6f}\n" for f, gap in values.items()))
        CACHE[scene.as_pointer()] = values, jumps
        for area in context.screen.areas if context.screen else ():
            area.tag_redraw()
        return {'FINISHED'}


class VALVE_OT_jump(bpy.types.Operator):
    bl_idname = "valve.jump"
    bl_label = "Go to measured pose"
    frame: bpy.props.IntProperty()
    def execute(self, context):
        context.scene.frame_set(self.frame)
        return {'FINISHED'}


class VALVE_PT_panel(bpy.types.Panel):
    bl_label = "Mitral valve"
    bl_idname = "VALVE_PT_panel"
    bl_space_type = 'VIEW_3D'
    bl_region_type = 'UI'
    bl_category = 'Valve'
    def draw(self, context):
        s, layout = context.scene, self.layout
        layout.scale_y=1.25
        layout.operator("valve.scan", icon='VIEWZOOM')
        if not current(s):
            layout.label(text="Measures the leaflet tips")
            return
        values, jumps = current(s)
        layout.label(text=f"{len(values)} frames measured",icon='CHECKMARK')
        for key, frame in jumps.items():
            layout.operator("valve.jump",text=f"{key}    /    {frame}",depress=s.frame_current==frame).frame=frame
        layout.separator()
        layout.label(text="Valve review.csv", icon='TEXT')
        layout.label(text="Re-scan after edits")


def draw():
    c = bpy.context
    s = c.scene
    if not current(s) or not c.space_data.show_region_ui:
        return
    values, jumps = current(s)
    f = s.frame_current
    if f not in values or s.frame_subframe != 0:
        return
    try:
        a, b = tips(s, c.evaluated_depsgraph_get())
    except ValueError:
        return
    project = lambda p: location_3d_to_region_2d(c.region,c.region_data,p)
    white, mint, gold = (.96,.98,1,1), (.35,.96,.84,1), (1,.79,.39,1)
    shader = gpu.shader.from_builtin('UNIFORM_COLOR')
    def line(points,color,width=2):
        gpu.state.line_width_set(width)
        shader.bind()
        shader.uniform_float('color', color)
        batch_for_shader(shader,'LINE_STRIP',{'pos':points}).draw(shader)
    def box(x,y,w,h,color):
        shader.bind()
        shader.uniform_float('color', color)
        batch_for_shader(shader,'TRI_FAN',{'pos':[(x,y),(x+w,y),(x+w,y+h),(x,y+h)]}).draw(shader)
    def label(x,y,text,size,color=white):
        blf.size(0,size)
        blf.color(0,*color)
        blf.position(0,x,y,0)
        blf.draw(0,text)
    sidebar = next((r.width for r in c.area.regions if r.type=='UI'),0)
    width = c.region.width-sidebar
    if width < 360: return
    gpu.state.blend_set('ALPHA')
    try:
        if c.region_data.view_distance < 10:
            # Project the two actual leading rows at close range. Never displace a contact.
            graph=c.evaluated_depsgraph_get()
            for name,color in zip(PARTS,(mint,gold)):
                obj=s.objects[name].evaluated_get(graph)
                edge=[project(obj.matrix_world @ obj.data.vertices[j].co) for j in range(COLS)]
                if all(p is not None for p in edge):
                    line(edge,(.03,.03,.04,1),7)
                    line(edge,color,3)
        y = min(a.y,b.y)-min(1.65,c.region_data.view_distance*.047)
        p,q,r,t = map(project,[a, Vector((a.x,y,a.z)),Vector((b.x,y,a.z)),b])
        if all(v is not None for v in (p,q,r,t)):
            line([p,q,r,t],(.035,.045,.05,1),5)
            line([p,q,r,t],mint,2)
            for v in (p,t):
                box(v.x-5,v.y-5,10,10,(.02,.07,.1,1))
                box(v.x-3,v.y-3,6,6,mint)
        x, y, w = 24, 34, width-48
        box(x,y,w,88,(.022,.043,.061,.94))
        label(x+16,y+58,"FRAME  %02d     /     X GAP"%f,14,mint)
        changed = abs(max(0,b.x-a.x)-values[f])>=TOL
        value = "Scan again" if changed else f"{values[f]:.3f} mm"
        label(x+15,y+19,value,26)
        if w>445:
            left, right = x+211,x+w-22
            first=min(values)
            xx=lambda i:left+(right-left)*(i-first)/(len(values)-1)
            yy=lambda g:y+17+54*g/values[jumps['Widest']]
            line([(left,y+17),(right,y+17)],(.37,.45,.5,1),1)
            line([(xx(i),yy(g)) for i,g in values.items()],mint,2)
            line([(xx(f),y+10),(xx(f),y+77)],gold,2)
            box(xx(f)-4,yy(values[f])-4,8,8,gold)
    finally:
        gpu.state.line_width_set(1)
        gpu.state.blend_set('NONE')


CLASSES = VALVE_OT_scan, VALVE_OT_jump, VALVE_PT_panel
def unregister():
    global HANDLE
    if HANDLE is not None:
        bpy.types.SpaceView3D.draw_handler_remove(HANDLE,'WINDOW')
        HANDLE=None
    for cls in reversed(CLASSES):
        bpy.utils.unregister_class(cls)
    CACHE.clear()
    bpy.app.driver_namespace.pop("minh_valve_unregister",None)


def register():
    global HANDLE
    old = bpy.app.driver_namespace.get("minh_valve_unregister")
    if old: old()
    for cls in CLASSES:
        bpy.utils.register_class(cls)
    if not bpy.app.background:
        HANDLE = bpy.types.SpaceView3D.draw_handler_add(draw,(), 'WINDOW','POST_PIXEL')
    bpy.app.driver_namespace["minh_valve_unregister"]=unregister


if __name__=="__main__":
    register()
