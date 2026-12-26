// Links to the stylesheet, the script and the fonts, stamped with what is in
// them.
//
// The files used to be served under a fixed name with a week's cache, so for
// seven days after an update a returning visitor got the new pages drawn with
// the old stylesheet. Putting a fingerprint of the contents in the address
// removes the choice between fresh and fast: a changed file is a new address,
// so every address can be cached for a year.
//
// The fingerprint is taken when the server starts, which is also when an
// update takes effect. There is still no build step.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const PREFIX = '/assets/';

/**
 * @param {string} root Absolute path of src/public.
 * @param {{ fingerprint?: boolean }} [options] Off in development, where files
 *   change under a running server and nothing is cached anyway.
 */
export function createAssets(root, { fingerprint = true } = {}) {
  const versions = new Map();

  if (fingerprint) {
    for (const entry of fs.readdirSync(root, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const file = path.join(entry.parentPath, entry.name);
      const digest = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('base64url');
      versions.set(path.relative(root, file).split(path.sep).join('/'), digest.slice(0, 10));
    }
  }

  return {
    /**
     * The address to put in a page for a file under src/public.
     * @param {string} name e.g. 'css/next.css'
     */
    url(name) {
      const version = versions.get(name);
      return version ? `${PREFIX}${name}?v=${version}` : `${PREFIX}${name}`;
    },

    /**
     * Whether a request names the file as it is now, and so may be cached for
     * good. An old or invented version gets a short cache instead: marking it
     * immutable would pin whatever is here today to the wrong address.
     */
    isCurrent(name, version) {
      return typeof version === 'string' && versions.get(name) === version;
    },
  };
}
