import { CalculateMetadataFunction, Composition } from "remotion";
import { AeydamTest } from "./AeydamTest";
import { Explainer10s } from "./Explainer10s";
import { Semi3D } from "./semi3d/Semi3D";
import { WhatIfHujan } from "./semi3d/WhatIfHujan";
import { ExplainerSemi3D } from "./semi3d/ExplainerSemi3D";
import { WhatIfSalju } from "./semi3d/WhatIfSalju";

type Props = {};

const calculateMetadata: CalculateMetadataFunction<Props> = () => {
  return {};
};

export const MyComposition = () => {
  return (
    <>
      <Composition
        id="MyComp"
        component={MyComponent}
        durationInFrames={60}
        fps={30}
        width={1280}
        height={720}
        calculateMetadata={calculateMetadata}
      />
      <Composition
        id="AeydamTest5s"
        component={AeydamTest}
        durationInFrames={150}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="AeydamSemi3D"
        component={Semi3D}
        durationInFrames={150}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="AeydamSemi3D10s"
        component={Semi3D}
        durationInFrames={300}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="Explainer10s"
        component={Explainer10s}
        durationInFrames={300}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="WhatIfHujan10s"
        component={WhatIfHujan}
        durationInFrames={300}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="ExplainerSemi3D10s"
        component={ExplainerSemi3D}
        durationInFrames={300}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="WhatIfSalju30s"
        component={WhatIfSalju}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
      />
    </>
  );
};

export const MyComponent: React.FC<Props> = () => {
  return null;
};
