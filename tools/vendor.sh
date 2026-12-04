#!/bin/sh
# Copies three.js from node_modules into public/vendor so the page runs as plain ES modules,
# no bundler. Run after `npm ci` or a version change.
set -e
cd "$(dirname "$0")/.."
rm -rf public/vendor/three && mkdir -p public/vendor/three/examples
cp -R node_modules/three/build public/vendor/three/build
cp -R node_modules/three/examples/jsm public/vendor/three/examples/jsm
echo "three $(node -p "require('./node_modules/three/package.json').version") -> public/vendor/three"
