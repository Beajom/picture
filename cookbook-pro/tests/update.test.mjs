import test from 'node:test';import assert from 'node:assert/strict';import {compareVersions} from '../public/update.mjs';
test('same version',()=>assert.equal(compareVersions('1.0.0-preview.3','1.0.0-preview.3'),0));
test('preview ordering',()=>assert.equal(compareVersions('1.0.0-preview.10','1.0.0-preview.3'),1));
test('release newer than preview',()=>assert.equal(compareVersions('1.0.0','1.0.0-preview.3'),1));
test('major and patch ordering',()=>{assert.equal(compareVersions('2.0.0','1.9.99'),1);assert.equal(compareVersions('1.0.0','1.0.1'),-1)});
test('reject bad version',()=>assert.throws(()=>compareVersions('latest','1.0.0')));
