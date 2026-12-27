'use strict';
/* Mac: firma la app «ad hoc» (sin cuenta de desarrollador) para que el chip de Apple la deje arrancar y el Mac
   no la dé por dañada. La primera vez hay que permitirla en Ajustes del Sistema → Privacidad y seguridad.
   En la versión universal se firma solo la app ya unida (Intel + chip de Apple), no las dos de paso («-temp»). */
const { execFileSync } = require('child_process');
const path = require('path');
exports.default = async function (ctx) {
  if (ctx.electronPlatformName !== 'darwin') return;
  if (/-temp$/.test(ctx.appOutDir)) return;
  const appPath = path.join(ctx.appOutDir, ctx.packager.appInfo.productFilename + '.app');
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', appPath], { stdio: 'inherit' });
  execFileSync('codesign', ['--verify', '--deep', '--strict', '--verbose=2', appPath], { stdio: 'inherit' });
  execFileSync('lipo', ['-archs', path.join(appPath, 'Contents', 'MacOS', ctx.packager.appInfo.productFilename)], { stdio: 'inherit' });
};
