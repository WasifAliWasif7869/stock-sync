"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Menu, Package, Plus, Store, Warehouse } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSession } from "@/components/layout/session-context";
import type { PermissionKey } from "@/lib/permissions";
import { useSidebar } from "@/components/ui/sidebar";

interface NavSlot {
  title: string;
  href: string;
  icon: LucideIcon;
  permission?: PermissionKey;
  exact?: boolean;
}

const SLOTS: NavSlot[] = [
  { title: "Home", href: "/dashboard", icon: LayoutDashboard, exact: true },
  {
    title: "Products",
    href: "/dashboard/products",
    icon: Package,
    permission: "product.view",
  },
  {
    title: "Stock",
    href: "/dashboard/inventory",
    icon: Warehouse,
    permission: "inventory.view",
  },
  { title: "Sales", href: "/dashboard/sales", icon: Store, permission: "sale.view" },
];

/**
 * Thumb-reachable navigation for phones. The sidebar sheet still holds
 * everything; this is the shortlist people hit all day.
 */
export function MobileNav() {
  const pathname = usePathname();
  const { can } = useSession();
  const { setOpenMobile } = useSidebar();

  const slots = SLOTS.filter((slot) => !slot.permission || can(slot.permission));
  const canSell = can("sale.create");

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden"
    >
      <div className="flex items-stretch justify-around px-1">
        {slots.slice(0, 2).map((slot) => (
          <NavButton
            key={slot.href}
            slot={slot}
            active={isActive(slot.href, slot.exact)}
          />
        ))}

        {canSell ? (
          <Link
            href="/dashboard/sales/new"
            className="flex min-w-14 flex-col items-center justify-center px-2 py-1.5"
            aria-label="New sale"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
              <Plus className="size-5" />
            </span>
            <span className="mt-0.5 text-[10px] font-medium leading-none">Sell</span>
          </Link>
        ) : null}

        {slots.slice(2).map((slot) => (
          <NavButton
            key={slot.href}
            slot={slot}
            active={isActive(slot.href, slot.exact)}
          />
        ))}

        <button
          type="button"
          onClick={() => setOpenMobile(true)}
          className="flex min-w-14 flex-col items-center gap-0.5 px-2 py-2 text-muted-foreground"
          aria-label="Open navigation menu"
        >
          <Menu className="size-5" />
          <span className="text-[10px] font-medium leading-none">More</span>
        </button>
      </div>
    </nav>
  );
}

function NavButton({ slot, active }: { slot: NavSlot; active: boolean }) {
  return (
    <Link
      href={slot.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-w-14 flex-col items-center gap-0.5 px-2 py-2 transition-colors",
        active ? "text-primary" : "text-muted-foreground",
      )}
    >
      <slot.icon className="size-5" />
      <span className="text-[10px] font-medium leading-none">{slot.title}</span>
    </Link>
  );
}
