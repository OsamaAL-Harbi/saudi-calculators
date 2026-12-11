// Runs before the app so the saved theme and language apply without a flash. External file: no inline script, so the CSP stays strict.
;(function () {
  try {
    var t = localStorage.getItem('saudi-calc:theme')
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t)
    var q = new URLSearchParams(location.search).get('lang')
    var l = q === 'ar' || q === 'en' ? q : localStorage.getItem('saudi-calc:lang')
    if (l === 'en') {
      document.documentElement.lang = 'en'
      document.documentElement.dir = 'ltr'
    }
  } catch (e) {
    /* storage unavailable */
  }
})()
