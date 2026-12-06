import React from "react";
import { AbsoluteFill } from "remotion";
import { colors, fonts } from "../theme";
import { ICON_NAMES, Icon } from "./Icons";

// Every icon with its name, for choosing icons while writing a script.
// Rendered to references/icons.jpg by tools/icon-sheet.sh.
export const IconSheet: React.FC = () => {
  const cols = 7;
  const cw = 1080 / cols;
  const ch = 200;
  return (
    <AbsoluteFill style={{ background: colors.board }}>
      {ICON_NAMES.map((n, i) => {
        const x = (i % cols) * cw;
        const y = 40 + Math.floor(i / cols) * ch;
        return (
          <React.Fragment key={n}>
            <Icon name={n} x={x + (cw - 100) / 2} y={y} size={100} at={0} still />
            <div style={{ position: "absolute", left: x, top: y + 122, width: cw, textAlign: "center", fontFamily: fonts.mono, fontSize: 22, color: colors.ink }}>{n}</div>
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};
