/** The admin's photo, or their initials on the theme gradient when there is no photo. */
export default function UserAvatar({ user, className = "h-9 w-9 text-sm" }) {
  const name = user?.name || "Admin";
  const initials = name.split(/\s+/).filter(Boolean).map((n) => n[0]).join("").slice(0, 2).toUpperCase() || "A";
  return user?.avatar ? (
    <img src={user.avatar} alt="" className={`shrink-0 rounded-full object-cover ${className}`} />
  ) : (
    <span className={`flex shrink-0 items-center justify-center rounded-full bg-linear-to-tr from-blue-600 to-indigo-500 font-bold text-white ${className}`}>
      {initials}
    </span>
  );
}
