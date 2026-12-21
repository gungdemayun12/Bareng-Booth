;(function () {
  try {
    var saved = localStorage.getItem('barengbooth-theme')
    var theme =
      saved === 'light' || saved === 'dark'
        ? saved
        : window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light'
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    var meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#131019' : '#fff8f0')
  } catch {
    // localStorage bisa diblokir di mode privat; biarkan tema default.
  }
})()
