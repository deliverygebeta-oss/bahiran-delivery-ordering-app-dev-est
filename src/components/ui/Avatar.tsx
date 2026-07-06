import { initials } from "../../lib/utils";

type AvatarProps = {
  src?: string;
  name?: string;
  size?: "sm" | "md" | "lg";
};

const sizes = {
  sm: "h-10 w-10 text-xs",
  md: "h-14 w-14 text-sm",
  lg: "h-24 w-24 text-xl"
};

export function Avatar({ src, name, size = "md" }: AvatarProps) {
  return (
    <div className={`${sizes[size]} grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#ffdcbd] font-display font-bold text-coffee-dark`}>
      {src ? <img src={src} alt={`${name || "User"} profile`} className="h-full w-full object-cover" /> : initials(name)}
    </div>
  );
}
