import { reddit } from '@devvit/web/server';

export const createPost = async () => {
  return await reddit.submitCustomPost({
    title: '🎨 Hue of the Day — guess today’s hidden color',
  });
};
