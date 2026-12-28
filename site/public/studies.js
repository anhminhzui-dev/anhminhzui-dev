(() => {
  const one = s => document.querySelector(s)
  const selector = one('#selector')
  const screen = one('#featured')
  const choose = button => {
    if (button.getAttribute('aria-pressed') === 'true') return
    const study = document.getElementById(button.dataset.study)
    const video = study.querySelector('video') || hen
    const url = study.querySelector('.actions a').href
    const play = !screen.paused
    screen.pause()
    screen.poster = video.poster
    screen.replaceChildren(...Array.from(video.querySelectorAll('source'), s => s.cloneNode()))
    screen.load()
    if (play) screen.play().catch(() => {})
    const title = button.dataset.label
    one('#try').href = one('#launch').href = url
    one('#try').textContent = 'Explore the ' + title + ' in 3D ↗'
    one('#launch').setAttribute('aria-label', 'Open interactive ' + title)
    one('#method').href = '#' + study.id
    one('#caption').textContent = button.dataset.caption
    for (const item of selector.children) item.setAttribute('aria-pressed', String(item === button))
  }
  // The hen opens inline below. Retain its video sources for the selector.
  const hen = one('#hen-vid')
  for (const button of selector.children) button.onclick = () => choose(button)
  selector.hidden = false
  const run = one('#recheck')
  run.hidden = false
  run.addEventListener('click', async () => {
    const report = one('#result')
    run.disabled = true
    report.textContent = 'Reading the saved measurements…'
    try {
      const response = await fetch(one('#counts').href)
      if (!response.ok) throw Error()
      const [header,...lines] = (await response.text()).trim().split(/\r?\n/)
      if (header !== 'slice_1based,reference_pixels,ai_pixels,intersection_pixels,xor_pixels,footprint_reference_pixels,footprint_ai_pixels,footprint_mass_pixels' || lines.length !== 63) throw Error()
      let total = 0, common = 0, peak = 0, slice = 0
      lines.forEach((line,i) => {
        const values = line.split(',')
        if (values.length !== 8 || values.some(v => !/^\d+$/.test(v) || +v > 512 * 512)) throw Error()
        const [n,reference,ai,both,only] = values.map(Number)
        if (n !== i+1 || both > Math.min(ai,reference) || only !== reference+ai-2*both || only+both > 512*512) throw Error()
        total += ai+reference
        common += both
        if (only > peak) { peak = only; slice = n }
      })
      if (!total) throw Error()
      report.textContent = '63 slices checked. Dice overlap ' + (200*common/total).toFixed(2) + '%. The largest difference is on slice ' + slice + ' (' + peak.toLocaleString('en-US') + ' pixels).'
      run.textContent = 'Run again'
    } catch {
      report.textContent = 'Unable to verify the counts. Download the CSV to inspect the data.'
    } finally { run.disabled = false }
  })
})()
