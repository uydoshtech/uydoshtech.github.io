const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('fullscreen listing photos accept horizontal swipes', () => {
  const css = fs.readFileSync('assets/listing-detail.css', 'utf8');
  const gallery = fs.readFileSync('assets/listing-detail-gallery.js', 'utf8');
  const miniApp = fs.readFileSync('assets/uydosh-mini-app.js', 'utf8');
  const listing = fs.readFileSync('listing.html', 'utf8');

  assert.match(css, /\.gallery-fullscreen \{[\s\S]*?touch-action:\s*none;/);
  assert.doesNotMatch(css, /\.gallery-fullscreen \{[\s\S]*?touch-action:\s*pan-y;/);
  assert.match(gallery, /GALLERY_FULLSCREEN_SWIPE_PX/);
  assert.match(gallery, /setPointerCapture/);
  assert.match(gallery, /showGalleryFullscreenPhoto\(galleryFullscreenIndex \+ \(dx < 0 \? 1 : -1\)\)/);
  assert.match(miniApp, /gallery-fullscreen-open/);
  assert.match(listing, /listing-detail-gallery\.js\?v=20261226-gallery-swipe/);
  assert.match(listing, /listing-detail\.css\?v=20261226-gallery-swipe/);
});
