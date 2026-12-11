import React from "react";
import { Composition } from "remotion";
import { Main } from "./Main";
import { H, W } from "./theme";
import { timeline } from "./timeline";

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Amping"
    component={Main}
    durationInFrames={timeline.totalFrames}
    fps={timeline.fps}
    width={W}
    height={H}
  />
);
