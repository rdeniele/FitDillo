import { STARTER_EXERCISES } from './seed/starterExercises';
import { formGuide } from './formGuides';
import { customVideo, exerciseVideo, youtubeDocument } from './videoSources';

it('maps catalog demonstrations to explicit publisher embeds or their original page', () => {
  for (const { id } of STARTER_EXERCISES) {
    const guide = formGuide(id);
    const source = exerciseVideo(id);
    if (!guide) expect(source).toBeUndefined();
    else if (['Hinge Health', 'StrengthLog'].includes(guide.publisher)) {
      expect(source).toEqual({ type: 'publisher', uri: guide.url });
    } else {
      expect(source).toEqual({ type: 'youtube', id: expect.stringMatching(/^[a-zA-Z0-9_-]{11}$/) });
    }
  }
  expect(exerciseVideo('leg_extension')).toEqual({ type: 'youtube', id: '4ZDm5EbiFI8' });
  expect(exerciseVideo('constructor')).toBeUndefined();
});

it('extracts only the video identifier from custom YouTube links', () => {
  const id = 'CjHIKDQ4RQo';
  for (const url of [
    'https://www.youtube.com/watch?v=' + id + '&feature=share',
    'https://youtu.be/' + id + '?t=30',
    'https://youtube.com/shorts/' + id,
    'https://www.youtube-nocookie.com/embed/' + id,
  ])
    expect(customVideo(url)).toEqual({ type: 'youtube', id });
  const html = youtubeDocument(id);
  expect(html).toContain('autoplay:0');
  expect(html).toContain('controls:1');
  expect(html).toContain('fs:1');
  expect(() => youtubeDocument('invalid')).toThrow();
});

it('keeps unsupported links out of the embedded player and recognizes direct media', () => {
  for (const url of [
    'https://example.org/tutorial',
    'https://youtube.com.example.org/watch?v=CjHIKDQ4RQo',
    'https://youtu.be/short',
    'http://example.org/clip.mp4',
    'file:///clip.mp4',
    'https://example.org/post?name=a.mp4',
  ])
    expect(customVideo(url)).toBeUndefined();
  for (const uri of [
    'https://example.org/clip.MP4?size=480',
    'https://example.org/play.m3u8',
    'https://example.org/file.m4v',
  ])
    expect(customVideo(uri)).toEqual({ type: 'file', uri });
});
