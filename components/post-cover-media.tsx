"use client";

import Image from "next/image";
import ShowcaseVideo from "@/components/showcase-video";
import { cn } from "@/lib/utils";

type PostCoverMediaProps = {
  title: string;
  imageUrl: string | null;
  videoUrl: string | null;
  /** Detail pages use controls; cards use muted in-view autoplay for performance. */
  variant: "detail" | "card";
  priority?: boolean;
  className?: string;
  sizes?: string;
};

export default function PostCoverMedia({
  title,
  imageUrl,
  videoUrl,
  variant,
  priority = false,
  className,
  sizes = "(max-width: 1024px) 100vw, 768px",
}: PostCoverMediaProps) {
  if (!videoUrl && !imageUrl) return null;

  if (videoUrl && variant === "detail") {
    return (
      <div
        className={cn(
          "overflow-hidden rounded-2xl border border-border/40 bg-muted/20",
          className,
        )}
      >
        <video
          src={videoUrl}
          poster={imageUrl ?? undefined}
          controls
          playsInline
          preload="metadata"
          aria-label={title}
          className="aspect-video h-auto w-full bg-black object-contain"
        >
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- fallback inside <video>
            <img src={imageUrl} alt={title} />
          ) : null}
        </video>
      </div>
    );
  }

  if (videoUrl && variant === "card") {
    return (
      <ShowcaseVideo
        src={videoUrl}
        poster={imageUrl ?? undefined}
        title={title}
        className={cn("aspect-video rounded-none", className)}
      />
    );
  }

  if (!imageUrl) return null;

  return (
    <div
      className={cn(
        "relative aspect-video overflow-hidden bg-muted/20",
        variant === "detail" && "rounded-2xl border border-border/40",
        className,
      )}
    >
      <Image
        src={imageUrl}
        alt={title}
        fill
        sizes={sizes}
        priority={priority}
        className={cn(
          "object-cover",
          variant === "card" &&
            "transition-transform duration-700 ease-out group-hover:scale-[1.04]",
        )}
      />
    </div>
  );
}
