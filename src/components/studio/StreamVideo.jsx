import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export default function StreamVideo({ stream, className, muted = true, onElement }) {
  const ref = useRef(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (element.srcObject !== stream) element.srcObject = stream || null;
  }, [stream]);

  useEffect(() => {
    if (onElement) onElement(ref.current);
  }, [onElement]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={cn("h-full w-full object-cover", className)}
    />
  );
}