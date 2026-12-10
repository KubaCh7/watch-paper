import { describe, expect, it } from 'vitest';
import { DEVICES, exportFileName, exportSize, getDevice } from '../shared/devices';

describe('devices', () => {
  it('uses Apple’s published native resolutions', () => {
    const px = Object.fromEntries(DEVICES.map((d) => [d.id, `${d.width}x${d.height}`]));
    expect(px).toEqual({
      '40': '324x394',
      '41': '352x430',
      '42': '374x446',
      '44': '368x448',
      '45': '396x484',
      '46': '416x496',
      '49': '410x502',
      '49u3': '422x514',
    });
  });

  it('every display is portrait and not 16:9', () => {
    for (const d of DEVICES) {
      expect(d.height).toBeGreaterThan(d.width);
      expect(d.height / d.width).toBeLessThan(1.3);
    }
  });
});

describe('export sizes', () => {
  it('2x doubles the native resolution', () => {
    expect(exportSize('46', 2)).toEqual({ width: 832, height: 992 });
    expect(exportSize('45', 2)).toEqual({ width: 792, height: 968 });
    expect(exportSize('49', 2)).toEqual({ width: 820, height: 1004 });
  });

  it('1x is the native resolution for every model', () => {
    for (const d of DEVICES) expect(exportSize(d.id, 1)).toEqual({ width: d.width, height: d.height });
  });

  it('unknown models throw', () => {
    expect(() => getDevice('38' as never)).toThrow();
  });
});

describe('file names', () => {
  it('slugifies the name and the model', () => {
    expect(exportFileName('Night Aurora', '46', 'png')).toBe('night-aurora-46-mm.png');
    expect(exportFileName('Zażółć gęślą', '49', 'heic')).toBe('zazolc-gesla-ultra-49-mm.heic');
    expect(exportFileName('   ', '41', 'png')).toBe('wallpaper-41-mm.png');
    expect(exportFileName('Night Aurora', '46', 'zip')).toBe('night-aurora-all-sizes.zip');
  });
});
