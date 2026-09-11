"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Menu, Search } from "lucide-react";
import type { PublicCategoryNode } from "@/modules/public/service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useRouter } from "next/navigation";

export function PublicNav({ categories }: { categories: PublicCategoryNode[] }) {
  const router = useRouter();
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);

  const search = (event: React.FormEvent) => {
    event.preventDefault();
    const query = term.trim();
    router.push(query ? `/products?q=${encodeURIComponent(query)}` : "/products");
  };

  return (
    <>
      <nav className="hidden items-center gap-1 md:flex">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/products">All products</Link>
        </Button>

        {categories.slice(0, 4).map((category) => (
          <CategoryMenu key={category.id} category={category} />
        ))}
      </nav>

      <form onSubmit={search} className="ml-auto flex max-w-xs flex-1 md:ml-4">
        <div className="relative w-full">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-8 pl-8"
            placeholder="Search products…"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            aria-label="Search products"
          />
        </div>
      </form>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="size-8 md:hidden">
            <Menu className="size-4" />
            <span className="sr-only">Browse categories</span>
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-[85vw] max-w-sm p-0">
          <SheetHeader className="border-b">
            <SheetTitle>Categories</SheetTitle>
          </SheetHeader>
          <ScrollArea className="h-[calc(100svh-4rem)]">
            <div className="p-2">
              <Link
                href="/products"
                className="block rounded px-3 py-2 text-sm font-medium hover:bg-muted"
                onClick={() => setOpen(false)}
              >
                All products
              </Link>
              <MobileTree categories={categories} onNavigate={() => setOpen(false)} />
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </>
  );
}

function CategoryMenu({ category }: { category: PublicCategoryNode }) {
  if (category.children.length === 0) {
    return (
      <Button variant="ghost" size="sm" asChild>
        <Link href={`/products?category=${category.slug}`}>{category.name}</Link>
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1">
          {category.name}
          <ChevronDown className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuItem asChild>
          <Link href={`/products?category=${category.slug}`}>
            All {category.name}
            <span className="ml-auto text-xs text-muted-foreground">
              {category.productCount}
            </span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {category.children.map((child) => (
          <SubMenu key={child.id} category={child} />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SubMenu({ category }: { category: PublicCategoryNode }) {
  if (category.children.length === 0) {
    return (
      <DropdownMenuItem asChild>
        <Link href={`/products?category=${category.slug}`}>
          {category.name}
          <span className="ml-auto text-xs text-muted-foreground">
            {category.productCount}
          </span>
        </Link>
      </DropdownMenuItem>
    );
  }

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>{category.name}</DropdownMenuSubTrigger>
      <DropdownMenuPortal>
        <DropdownMenuSubContent className="w-52">
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            <Link
              href={`/products?category=${category.slug}`}
              className="hover:underline"
            >
              All {category.name}
            </Link>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {category.children.map((child) => (
            <SubMenu key={child.id} category={child} />
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuPortal>
    </DropdownMenuSub>
  );
}

function MobileTree({
  categories,
  onNavigate,
  depth = 0,
}: {
  categories: PublicCategoryNode[];
  onNavigate: () => void;
  depth?: number;
}) {
  return (
    <>
      {categories.map((category) => (
        <div key={category.id}>
          <Link
            href={`/products?category=${category.slug}`}
            className="flex items-center justify-between rounded px-3 py-2 text-sm hover:bg-muted"
            style={{ paddingLeft: `${12 + depth * 14}px` }}
            onClick={onNavigate}
          >
            <span className="truncate">{category.name}</span>
            <span className="text-xs text-muted-foreground">{category.productCount}</span>
          </Link>
          {category.children.length > 0 ? (
            <MobileTree
              categories={category.children}
              onNavigate={onNavigate}
              depth={depth + 1}
            />
          ) : null}
        </div>
      ))}
    </>
  );
}
