async function readAsset(path) {
  const response = await fetch(path)
  if (!response.ok) throw new Error('Could not load ' + path)
  return response
}

async function embeddedFont(path) {
  const data = await (await readAsset(path)).arrayBuffer()
  const bytes = new Uint8Array(data)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return 'data:font/ttf;base64,' + btoa(binary)
}

async function offlineGame() {
  const html = await (await readAsset('index.html')).text()
  const page = new DOMParser().parseFromString(html, 'text/html')
  page.getElementById('downloader').remove()
  page.getElementById('download').remove()

  const stylesheet = page.querySelector('link[rel="stylesheet"]')
  const scripts = [...page.querySelectorAll('script[src]')]
  const fontPath = 'fonts/Jersey10-Regular.ttf'
  const [css, font, license, ...sources] = await Promise.all([
    readAsset(stylesheet.getAttribute('href')).then(r => r.text()),
    embeddedFont(fontPath),
    readAsset('fonts/OFL.txt').then(r => r.text()),
    ...scripts.map(script => readAsset(script.getAttribute('src')).then(r => r.text()))
  ])
  const style = page.createElement('style')
  style.textContent = css.replace(fontPath, font) + '\n/*\n' + license + '*/\n'
  stylesheet.replaceWith(style)

  scripts.forEach((script, index) => {
    const inline = page.createElement('script')
    inline.dataset.source = script.getAttribute('src')
    inline.textContent = '\n' + sources[index].replace(/<\/script/gi, '<\\/script') + '\n'
    script.remove()
    page.body.append(inline, '\n')
  })
  return new Blob(['<!doctype html>\n', page.documentElement.outerHTML], { type: 'text/html;charset=utf-8' })
}

if (location.protocol !== 'file:') {
  const button = byId('download')
  button.hidden = false
  button.onclick = async () => {
    button.disabled = true
    try {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(await offlineGame())
      link.download = 'Puff Patrol.html'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      toast('Open Puff Patrol.html to play offline')
    } catch {
      toast('Download failed. Connect and try again.')
    } finally {
      button.disabled = false
    }
  }
}
