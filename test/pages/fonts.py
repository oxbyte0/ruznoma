import glob
F='node_modules/@fontsource-variable/onest/files/onest-%s-wght-normal.woff2'
R={'cyrillic-ext':'U+0460-052F','cyrillic':'U+0400-045F','latin':'U+0000-00FF,U+2000-206F'}
CSS=''.join("@font-face{font-family:Onest;font-weight:100 900;src:url(https://fonts.gstatic.com/%s) format('woff2');unicode-range:%s}"%(k,v) for k,v in R.items())
def fonts(c):
    c.route('**/fonts.googleapis.com/**',lambda r:r.fulfill(status=200,content_type='text/css',body=CSS,headers={'access-control-allow-origin':'*'}))
    c.route('**/fonts.gstatic.com/**',lambda r:r.fulfill(status=200,path=F%r.request.url.split('/')[-1],content_type='font/woff2',headers={'access-control-allow-origin':'*'}))
