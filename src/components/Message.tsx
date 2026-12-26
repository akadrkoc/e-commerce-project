import Link from "next/link";

interface Props {
  title: string;
  children: React.ReactNode;
  icon?: string;
  iconClassName?: string;
  link?: { href: string; label: string };
}

/** Centered full-page message, shared by the confirmation and error pages. */
export default function Message({
  title,
  children,
  icon,
  iconClassName = "bg-zinc-100",
  link = { href: "/products", label: "Browse Products" },
}: Props) {
  return (
    <section className="mx-auto flex max-w-6xl flex-col items-center px-6 py-32 text-center">
      {icon && (
        <div
          aria-hidden="true"
          className={`mb-6 flex h-20 w-20 items-center justify-center rounded-full text-3xl ${iconClassName}`}
        >
          {icon}
        </div>
      )}
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <div className="mt-3 text-zinc-500">{children}</div>
      <Link
        href={link.href}
        className="mt-8 rounded-full bg-black px-8 py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
      >
        {link.label}
      </Link>
    </section>
  );
}
