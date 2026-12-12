export type Tone = "protect" | "exposed" | "excess";

export interface SegStyle {
  kind: string;
  masked: boolean;
  tag?: string | undefined;
  tone?: Tone | undefined;
}

interface SegProps extends SegStyle {
  text: string;
  /** Show the original text through the mask. */
  original?: boolean;
  active?: boolean;
  pinned?: boolean;
  label?: string;
  onHover?: (on: boolean) => void;
  onPin?: () => void;
}

/**
 * One run of document text. The text is always rendered as a plain text node;
 * status cues are added by CSS from data attributes so the text itself stays exact.
 */
export function Seg({
  text,
  kind,
  masked,
  tag,
  tone,
  original = false,
  active = false,
  pinned = false,
  label,
  onHover,
  onPin,
}: SegProps) {
  const data = {
    "data-kind": kind,
    "data-masked": masked ? "true" : "false",
    "data-original": masked && original ? "true" : "false",
    "data-active": active ? "true" : "false",
    ...(tag ? { "data-tag": tag } : {}),
    ...(tone ? { "data-tone": tone } : {}),
  };
  if (!onHover || !onPin) {
    return (
      <span className="seg" {...data} {...(label ? { title: label } : {})}>
        <span className="seg-text">{text}</span>
      </span>
    );
  }
  return (
    <span
      className="seg"
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={pinned}
      {...data}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      onClick={onPin}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onPin();
        }
      }}
    >
      <span className="seg-text">{text}</span>
    </span>
  );
}
