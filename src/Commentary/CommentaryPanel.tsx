/**
 * Bitburner 中文版新增文件：解说面板。
 *
 * Shows what the player (or a bot) is doing and what it wants to do next, on top of the game.
 * Scripts control it by writing JSON to text files on the home computer, which costs no RAM:
 *   ns.write("commentary-auto.txt", JSON.stringify({ goal, doing, why, next }), "w")
 */
import React, { useEffect, useState } from "react";
import Draggable from "react-draggable";
import { Box, Paper, Typography } from "@mui/material";
import { Player } from "@player";
import { Settings } from "../Settings/Settings";
import type { TextFilePath } from "../Paths/TextFilePath";

const storageKey = "bitburner-zh:commentary";
const sources = [
  { file: "commentary-manual.txt" as TextFilePath, label: "Claude 亲手操作" },
  { file: "commentary-auto.txt" as TextFilePath, label: "Claude 写的脚本" },
];
const fields = [
  { key: "doing", label: "正在做" },
  { key: "why", label: "为什么" },
  { key: "next", label: "接下来" },
] as const;

type Entry = Partial<Record<"goal" | "doing" | "why" | "next", string>>;

export const isCommentaryEnabled = () => localStorage.getItem(storageKey) !== "0";
export const setCommentaryEnabled = (value: boolean) => localStorage.setItem(storageKey, value ? "1" : "0");

function readEntry(file: TextFilePath): Entry | null {
  const text = Player.getHomeComputer().textFiles.get(file)?.text;
  if (!text) return null;
  try {
    const data: unknown = JSON.parse(text);
    if (typeof data !== "object" || data === null) return null;
    return Object.fromEntries(Object.entries(data).filter(([, value]) => typeof value === "string"));
  } catch {
    return null;
  }
}

/** Marks clicks, so that spectators can see where the player clicked. */
function useClickMarks(active: boolean): { id: number; x: number; y: number }[] {
  const [marks, setMarks] = useState<{ id: number; x: number; y: number }[]>([]);
  useEffect(() => {
    if (!active) return;
    let nextId = 0;
    const onPointerDown = (event: PointerEvent) => {
      const id = nextId++;
      setMarks((old) => [...old, { id, x: event.clientX, y: event.clientY }]);
      setTimeout(() => setMarks((old) => old.filter((mark) => mark.id !== id)), 1200);
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => window.removeEventListener("pointerdown", onPointerDown, true);
  }, [active]);
  return marks;
}

export function CommentaryPanel(): React.ReactElement | null {
  const [state, setState] = useState("[]");
  const [history, setHistory] = useState<{ time: string; text: string }[]>([]);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    const id = setInterval(() => {
      const entries = isCommentaryEnabled()
        ? sources.map(({ file, label }) => ({ label, entry: readEntry(file) })).filter(({ entry }) => entry?.doing)
        : [];
      setState(JSON.stringify(entries));
    }, 300);
    return () => clearInterval(id);
  }, []);

  const entries = JSON.parse(state) as { label: string; entry: Entry }[];
  const doings = entries.map(({ entry }) => entry.doing).join("\n");
  useEffect(() => {
    const time = new Date().toLocaleTimeString("zh-CN", { hour12: false });
    setHistory((old) => {
      const recent = new Set(old.slice(-2).map((item) => item.text));
      const added = doings.split("\n").filter((text) => text && !recent.has(text));
      return [...old, ...added.map((text) => ({ time, text }))].slice(-5);
    });
  }, [doings]);

  const marks = useClickMarks(entries.length > 0);
  if (entries.length === 0) return null;

  const goal = entries.find(({ entry }) => entry.goal)?.entry.goal;
  return (
    <>
      <Draggable handle=".commentary-drag" bounds="body">
        <Paper
          data-no-zh
          square
          sx={{
            position: "fixed",
            right: 8,
            bottom: 8,
            width: 340,
            maxWidth: "calc(100vw - 16px)",
            zIndex: 1600,
            p: 1,
            opacity: 0.94,
            border: `1px solid ${Settings.theme.primary}`,
          }}
        >
          <Box
            className="commentary-drag"
            sx={{ cursor: "grab", display: "flex", justifyContent: "space-between" }}
            onDoubleClick={() => setOpen((old) => !old)}
          >
            <Typography color="secondary">解说面板</Typography>
            <Typography sx={{ cursor: "pointer" }} onClick={() => setOpen((old) => !old)}>
              {open ? "收起" : "展开"}
            </Typography>
          </Box>
          {goal && <Typography sx={{ color: Settings.theme.money }}>目标：{goal}</Typography>}
          {entries.map(({ label, entry }) => (
            <Box key={label} sx={{ mt: 0.5, pt: 0.5, borderTop: `1px solid ${Settings.theme.welllight}` }}>
              <Typography sx={{ color: Settings.theme.info }}>{label}</Typography>
              {fields
                .filter(({ key }) => entry[key] && (open || key === "doing"))
                .map(({ key, label }) => (
                  <Typography key={key} sx={{ overflowWrap: "anywhere" }}>
                    <span style={{ color: Settings.theme.secondary }}>{label}：</span>
                    {entry[key]}
                  </Typography>
                ))}
            </Box>
          ))}
          {open && history.length > 1 && (
            <Box sx={{ mt: 0.5, pt: 0.5, borderTop: `1px solid ${Settings.theme.welllight}` }}>
              {history.slice(0, -1).map(({ time, text }, i) => (
                <Typography key={i} noWrap sx={{ color: Settings.theme.secondary, fontSize: "0.8em" }}>
                  {time} {text}
                </Typography>
              ))}
            </Box>
          )}
        </Paper>
      </Draggable>
      {marks.map(({ id, x, y }) => (
        <Box
          key={id}
          sx={{
            position: "fixed",
            left: x - 18,
            top: y - 18,
            width: 36,
            height: 36,
            borderRadius: "50%",
            border: `3px solid ${Settings.theme.money}`,
            pointerEvents: "none",
            zIndex: 30000,
            animation: "commentary-click 1.2s ease-out forwards",
            "@keyframes commentary-click": {
              from: { transform: "scale(0.3)" },
              to: { transform: "scale(1.4)", opacity: 0 },
            },
          }}
        />
      ))}
    </>
  );
}
