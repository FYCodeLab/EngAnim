import React from 'react';
import './font.css';
import { AbsoluteFill, Composition, registerRoot, useCurrentFrame, useVideoConfig } from 'remotion';

// Same scene file as the preview and the offline renderer — change the require
// to point at another scene in ../scenes/.
const scene = require('../scenes/demo.cjs');

export const ComponentScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      <div
        style={{ width: '100%', height: '100%' }}
        dangerouslySetInnerHTML={{ __html: scene.scene(frame / fps) }}
      />
    </AbsoluteFill>
  );
};

const Root: React.FC = () => (
  <Composition
    id="ComponentScene"
    component={ComponentScene}
    durationInFrames={Math.round(scene.duration * 30)}
    fps={30}
    width={scene.width}
    height={scene.height}
  />
);

registerRoot(Root);
