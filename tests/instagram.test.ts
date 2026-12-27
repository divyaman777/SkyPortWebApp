import { describe, expect, it } from 'vitest';
import { deviceOf, instagramAddress, instagramSteps } from '@/lib/share/instagram';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Mobile Safari/537.36';

describe('which device this is', () => {
  it('knows phones from computers', () => {
    expect(deviceOf({ userAgent: IPHONE, maxTouchPoints: 5 })).toBe('apple');
    expect(deviceOf({ userAgent: ANDROID, maxTouchPoints: 5 })).toBe('android');
    expect(deviceOf({ userAgent: MAC, maxTouchPoints: 0 })).toBe('computer');
  });

  it('knows an iPad, which says that it is a Mac', () => {
    expect(deviceOf({ userAgent: MAC, maxTouchPoints: 5 })).toBe('apple');
  });
});

describe('the way to Instagram by hand', () => {
  it('sends iPhones and iPads to Photos, because Instagram does not look into Files', () => {
    expect(instagramSteps('apple', 'picture', 'story')[0]).toContain('Save to Photos');
    expect(instagramSteps('apple', 'video', 'story')[0]).toContain('Save Video');
  });

  it('asks for the link sticker in stories only', () => {
    expect(instagramSteps('android', 'video', 'story').join(' ')).toContain('Link sticker');
    expect(instagramSteps('android', 'video', 'post').join(' ')).not.toContain('Link sticker');
  });

  it('never sends a computer to the story camera, which only the phone app has', () => {
    expect(instagramAddress('computer', 'story')).toBe('https://www.instagram.com/');
    expect(instagramAddress('apple', 'story')).toBe('https://www.instagram.com/create/story');
  });
});
