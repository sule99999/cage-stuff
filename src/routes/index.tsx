import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { CageGame } from "@/game/logic";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState("鸡兔塞笼");

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const game = new CageGame(canvas, setStatus);
    game.start();
    return () => game.stop();
  }, []);

  return (
    <main className="stage">
      <h1 className="sr-only">鸡兔塞笼</h1>
      <canvas ref={ref} aria-label="鸡兔塞笼" />
      <p className="sr-only" aria-live="polite">
        {status}
      </p>
    </main>
  );
}
