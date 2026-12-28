import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  catPetDefaults,
  catVisible,
  parseCatPetSettings,
} from '../../src/features/cat-pet/settings';
import controller from '../../src/features/cat-pet/vendor/controller.js';

describe('Cat Pet settings', () => {
  it('defaults to off, laser cursor and hidden during solve/inspection', () => {
    expect(parseCatPetSettings(null)).toEqual(catPetDefaults);
    expect(catPetDefaults).toMatchObject({
      enabled: false,
      behavior: 'follow',
      size: 82,
      speed: 1,
      cursorStyle: 'laser',
      laserSize: 6,
      laserGlow: 75,
      laserColor: '#FF1515',
      hideDuringSolve: true,
      hideDuringInspection: true,
    });
  });

  it('uses mobile defaults and preserves existing mode and custom size', () => {
    expect(parseCatPetSettings(null, true)).toMatchObject({
      behavior: 'auto',
      size: 56,
    });
    expect(
      parseCatPetSettings('{"enabled":true,"follow":true,"size":82}', true),
    ).toMatchObject({
      enabled: true,
      behavior: 'auto',
      size: 56,
    });
    expect(parseCatPetSettings('{"follow":false,"size":63}')).toMatchObject({
      behavior: 'idle',
      size: 63,
    });
    expect(
      parseCatPetSettings('{"behavior":"roam","size":82}', true),
    ).toMatchObject({
      behavior: 'roam',
      size: 82,
    });
    expect(
      parseCatPetSettings('{"behavior":"invalid","size":10}', true),
    ).toMatchObject({
      behavior: 'auto',
      size: 56,
    });
  });

  it('keeps valid fields and replaces only invalid ones', () => {
    const parsed = parseCatPetSettings(
      JSON.stringify({
        enabled: true,
        size: 999,
        speed: 1.5,
        cursorStyle: 'sparkles',
        laserColor: '#00ff88',
        hideDuringSolve: 'yes',
        extra: 1,
      }),
    );
    expect(parsed).toEqual({
      ...catPetDefaults,
      enabled: true,
      speed: 1.5,
      laserColor: '#00FF88',
    });
    expect(parsed).not.toHaveProperty('extra');
  });

  it.each(['{', '[]', '"x"', 'null'])('recovers from corrupt value %s', (raw) =>
    expect(parseCatPetSettings(raw)).toEqual(catPetDefaults),
  );

  it('hides the cat only for the activities the user chose', () => {
    const both = { hideDuringSolve: true, hideDuringInspection: true };
    expect(catVisible(both, 'idle')).toBe(true);
    expect(catVisible(both, 'inspecting')).toBe(false);
    expect(catVisible(both, 'solving')).toBe(false);
    const none = { hideDuringSolve: false, hideDuringInspection: false };
    expect(catVisible(none, 'inspecting')).toBe(true);
    expect(catVisible(none, 'solving')).toBe(true);
  });
});

describe('vendored Cat Cursor Pet engine', () => {
  // SHA-256 of the files copied from CatCursor src/engine/vendor (LF).
  const hashes = {
    'clips.js':
      '676ec823d10a0447e2a4ea844dfffce694c783c21ab2e290281e525cfc8dc447',
    'controller.js':
      '1c186c738b10b4abca590a874935d1f43439577bff1752bb0a13fa49f2cfa79e',
    'pose.js':
      '269f72c88d48934ed825fd7ced0d9988fc9cfde3f28d157fce85ab3c89c5606a',
    'rig.js':
      '3dd66b46b5272068f988a88cf9d3906a5d809769d3df275dd785cd72ec76bf13',
    'controller.d.ts':
      'b207ade5eced1e5668d4a7e60727831675433d2a2f9b96eee5bab5b04847a94d',
    'rig.d.ts':
      'c295ab4677148689106c8b2049c0cfd71c6b5344b68f24effda09d34add0c51b',
  };

  it.each(Object.entries(hashes))('%s is unmodified', (file, hash) => {
    const text = readFileSync(
      new URL(`../../src/features/cat-pet/vendor/${file}`, import.meta.url),
      'utf8',
    ).replace(/\r\n/g, '\n');
    expect(createHash('sha256').update(text).digest('hex')).toBe(hash);
  });

  it('keeps the MIT notice shipped with the build', () => {
    const notice = readFileSync(
      new URL('../../public/licenses/cat-cursor-pet-MIT.txt', import.meta.url),
      'utf8',
    );
    expect(notice).toContain('MIT License');
    expect(notice).toContain('thanhphu3495-hub');
  });

  it('runs headless and walks towards the pointer', () => {
    const cat = controller.create({
      x: 400,
      y: 300,
      scale: 0.82,
      reducedMotion: false,
    });
    cat.setBounds(1200, 800);
    const states = new Set<string>();
    let frame = cat.update(1 / 60, 0);
    for (let i = 1; i <= 240; i++) {
      const t = i * (1000 / 60);
      cat.pointerMove(400 + i * 3, 300, t);
      frame = cat.update(1 / 60, t);
      states.add(frame.state);
    }
    expect(frame.x).toBeGreaterThan(600);
    expect([...states].some((s) => /walk|run|trot/.test(s))).toBe(true);
  });
});
