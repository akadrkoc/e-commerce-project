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
  iconClassName = "bg-surface",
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
      <h1 className="font-heading text-4xl">{title}</h1>
      <div className="mt-3 text-muted">{children}</div>
      <Link
        href={link.href}
        className="btn-primary mt-8"
      >
        {link.label}
      </Link>
    </section>
  );
}
