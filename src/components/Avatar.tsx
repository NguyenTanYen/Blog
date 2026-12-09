interface Props {
  src?: string | null;
  name?: string | null;
  size?: number;
}

export default function Avatar({ src, name, size = 36 }: Props) {
  const style = { width: size, height: size, fontSize: size * 0.42 };
  if (src) {
    // no-referrer: ảnh đại diện Google đôi khi chặn khi có Referer
    return <img className="avatar" src={src} alt={name ?? ''} style={style} referrerPolicy="no-referrer" />;
  }
  const initial = (name?.trim()[0] ?? '?').toUpperCase();
  return (
    <span className="avatar avatar-fallback" style={style} aria-hidden>
      {initial}
    </span>
  );
}
