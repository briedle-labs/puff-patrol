// A saved game keeps its original layout so another export starts with an empty board.
const packedLayout = document.getElementById('packedLayout')
const canDownload = !!packedLayout || location.protocol !== 'file:'
let bundle

async function readAsset(path) {
  const response = await fetch(path)
  if (!response.ok) throw new Error('Could not load ' + path)
  return response
}

async function embeddedFont(path) {
  const data = await (await readAsset(path)).arrayBuffer()
  let binary = ''
  for (const byte of new Uint8Array(data)) binary += String.fromCharCode(byte)
  return 'data:font/ttf;base64,' + btoa(binary)
}

async function gameFiles() {
  if (packedLayout) {
    const scripts = [...document.querySelectorAll('script[data-source]')]
    return {
      html:JSON.parse(packedLayout.textContent),
      style:byId('packedStyle').textContent,
      sources:new Map(scripts.map(script => [script.dataset.source,script.textContent]))
    }
  }

  const html = await (await readAsset('index.html')).text()
  const page = new DOMParser().parseFromString(html,'text/html')
  const paths = [...page.querySelectorAll('script[src]')].map(s => s.getAttribute('src'))
  const fontPath = 'fonts/Oxanium.ttf'
  const [css, font, license, ...scripts] = await Promise.all([
    readAsset(page.querySelector('link[rel=stylesheet]').getAttribute('href')).then(r => r.text()),
    embeddedFont(fontPath),
    readAsset('fonts/OFL.txt').then(r => r.text()),
    ...paths.map(path => readAsset(path).then(r => r.text()))
  ])
  const style = css.replace(fontPath,font) + '\n/*\n' + license + '*/\n'
  const sources = new Map(paths.map((path,i) => [path,'\n' + scripts[i] + '\n']))
  return { html, style, sources }
}

async function offlineGame(settings) {
  bundle ??= await gameFiles()
  const page = new DOMParser().parseFromString(bundle.html,'text/html')
  page.getElementById('download').remove()
  for (const link of page.querySelectorAll('link[rel=manifest],link[rel=apple-touch-icon]')) link.remove()
  // A copy of a remix keeps its edited rules even when no new settings are chosen.
  if (settings || document.documentElement.dataset.campaign) page.documentElement.dataset.campaign = 'classic'

  const style = page.createElement('style')
  style.id = 'packedStyle'
  style.textContent = bundle.style
  page.querySelector('link[rel=stylesheet]').replaceWith(style)

  const layout = page.createElement('script')
  layout.type = 'application/json'
  layout.id = 'packedLayout'
  layout.textContent = JSON.stringify(bundle.html).replaceAll('<','\\u003c')
  page.body.append(layout,'\n')

  for (const script of page.querySelectorAll('script[src]')) {
    const path = script.getAttribute('src')
    const inline = page.createElement('script')
    inline.dataset.source = path
    let source = bundle.sources.get(path)
    if (path === 'rules.js' && settings) source = Remix.source(source,settings)
    inline.textContent = source.replace(/<\/script/gi, '<\\/script')
    // This one hides the tower game before the page paints, so it stays in the head.
    if (path === 'opening.js') script.replaceWith(inline)
    else {
      script.remove()
      page.body.append(inline,'\n')
    }
  }
  return new Blob(['<!doctype html>\n',page.documentElement.outerHTML],{type:'text/html;charset=utf-8'})
}

async function downloadGame(button, settings, notice = toast) {
  button.disabled = true
  button.setAttribute('aria-busy','true')
  const label = button.querySelector('span') || button
  const original = label.textContent
  label.textContent = 'Preparing…'
  try {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(await offlineGame(settings))
    link.download = settings ? 'Saucer Siege - Remix.html' : 'Saucer Siege.html'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href),30000)
    notice('Open ' + link.download + ' to play offline.')
  } catch (error) {
    console.warn('Game download failed',error)
    notice(packedLayout ? 'Check the starting values in this file.' : 'Download failed. Connect and try again.')
  } finally {
    button.disabled = false
    button.removeAttribute('aria-busy')
    label.textContent = original
  }
}

if (byId('download') && canDownload) {
  const button = byId('download')
  button.hidden = false
  button.onclick = () => downloadGame(button,Remix.read(location.hash))
}
