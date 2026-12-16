#!/bin/sh
set -eu

cp LICENSE dist/licenses/GPL-3.0.txt
cp pages/about.html dist/
git archive --format=tar.gz --prefix=keysong/ --output=dist/source.tar.gz HEAD
