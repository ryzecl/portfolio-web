// components/nav-main.tsx
'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@/components/ui/sidebar';

export interface NavMainItemData {
  title: string;
  url: string;
  icon: LucideIcon;
  isActive?: boolean;
  items?: {
    title: string;
    url: string;
  }[];
}

interface NavMainProps {
  items: NavMainItemData[];
}

function NavCollapsibleItem({
  item,
  pathname,
}: {
  item: NavMainItemData;
  pathname: string;
}) {
  const { state, isMobile } = useSidebar();
  const isCollapsedDesktop = state === 'collapsed' && !isMobile;

  const isItemActive =
    pathname === item.url || (item.url !== '/admin' && pathname.startsWith(item.url));
  const [isOpen, setIsOpen] = useState(isItemActive);
  const [flyoutOpen, setFlyoutOpen] = useState(false);

  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openedByHoverRef = useRef(false);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const handleMouseEnter = useCallback(() => {
    clearCloseTimer();
    openedByHoverRef.current = true;
    setFlyoutOpen(true);
  }, [clearCloseTimer]);

  const handleContentMouseEnter = useCallback(() => {
    clearCloseTimer();
  }, [clearCloseTimer]);

  const handleMouseLeave = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setFlyoutOpen(false);
    }, 130);
  }, [clearCloseTimer]);

  useEffect(() => {
    return () => clearCloseTimer();
  }, [clearCloseTimer]);

  // Otomatis buka collapsible ketika user berpindah ke rute di dalam grup ini
  useEffect(() => {
    if (isItemActive) {
      setIsOpen(true);
    }
  }, [isItemActive]);

  // Tutup flyout otomatis saat berpindah halaman atau sidebar kembali di-expand
  useEffect(() => {
    setFlyoutOpen(false);
  }, [pathname, isCollapsedDesktop]);

  if (!item.items || item.items.length === 0) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          asChild
          tooltip={item.title}
          isActive={isItemActive}
          className={
            isItemActive
              ? 'bg-accent/10 text-accent-strong dark:text-blue-400 font-medium border-l-2 border-accent rounded-l-none'
              : 'text-muted hover:text-foreground'
          }
        >
          <Link href={item.url}>
            <item.icon />
            <span>{item.title}</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  }

  // Mode Mini / Icon-Only (Desktop Collapsed): tampilkan flyout sub-menu satu per satu saat di-hover atau diklik/keyboard
  if (isCollapsedDesktop) {
    return (
      <SidebarMenuItem
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <Popover open={flyoutOpen} onOpenChange={setFlyoutOpen}>
          <PopoverTrigger asChild>
            <SidebarMenuButton
              isActive={isItemActive}
              aria-label={item.title}
              className={`cursor-pointer w-full transition-colors ${
                isItemActive
                  ? 'text-accent-strong dark:text-blue-400 font-semibold bg-accent/10'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              <item.icon className="shrink-0" />
              <span>{item.title}</span>
            </SidebarMenuButton>
          </PopoverTrigger>

          <PopoverContent
            side="right"
            align="start"
            sideOffset={10}
            onMouseEnter={handleContentMouseEnter}
            onMouseLeave={handleMouseLeave}
            onOpenAutoFocus={(event) => {
              if (openedByHoverRef.current) {
                event.preventDefault();
                openedByHoverRef.current = false;
              }
            }}
            className="w-52 rounded-xl border border-sidebar-border bg-sidebar p-1.5 text-sidebar-foreground shadow-lg backdrop-blur-none"
          >
            <div className="px-2.5 py-1.5 mb-1 border-b border-sidebar-border/70 flex items-center gap-2">
              <item.icon
                className="w-3.5 h-3.5 text-accent dark:text-blue-400 shrink-0"
                aria-hidden="true"
              />
              <span className="text-xs font-mono font-semibold text-sidebar-foreground tracking-tight truncate">
                {item.title}
              </span>
            </div>

            <ul className="flex flex-col gap-0.5" role="menu" aria-label={`${item.title} submenu`}>
              {item.items.map((subItem, idx) => {
                const isSubActive = pathname === subItem.url;
                return (
                  <li
                    key={subItem.title}
                    role="none"
                    className="animate-sidebar-subitem"
                    style={{ animationDelay: `${idx * 45}ms` }}
                  >
                    <Link
                      href={subItem.url}
                      role="menuitem"
                      onClick={() => setFlyoutOpen(false)}
                      className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring ${
                        isSubActive
                          ? 'bg-accent/10 text-accent-strong dark:text-blue-400 font-semibold'
                          : 'text-muted hover:bg-sidebar-accent hover:text-sidebar-accent-foreground font-medium'
                      }`}
                    >
                      <span className="truncate">{subItem.title}</span>
                      {isSubActive && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-accent dark:bg-blue-400 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </PopoverContent>
        </Popover>
      </SidebarMenuItem>
    );
  }

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
      className="group/collapsible"
    >
      <SidebarMenuItem>
        <CollapsibleTrigger asChild>
          <SidebarMenuButton
            tooltip={item.title}
            isActive={isItemActive}
            className={`cursor-pointer w-full transition-colors ${
              isItemActive
                ? 'text-accent-strong dark:text-blue-400 font-semibold bg-accent/5'
                : 'text-muted hover:text-foreground'
            }`}
          >
            <item.icon className="shrink-0" />
            <span className="flex-1 text-left">{item.title}</span>
            <ChevronRight className="ml-auto w-4 h-4 text-muted/60 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
          </SidebarMenuButton>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <SidebarMenuSub>
            {item.items.map((subItem) => {
              const isSubActive = pathname === subItem.url;
              return (
                <SidebarMenuSubItem key={subItem.title}>
                  <SidebarMenuSubButton
                    asChild
                    isActive={isSubActive}
                    className={
                      isSubActive
                        ? 'text-accent-strong dark:text-blue-400 font-medium bg-accent/10'
                        : 'text-muted hover:text-foreground'
                    }
                  >
                    <Link href={subItem.url}>
                      <span>{subItem.title}</span>
                    </Link>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              );
            })}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  );
}

export function NavMain({ items }: NavMainProps) {
  const pathname = usePathname();

  return (
    <SidebarGroup>
      <SidebarGroupLabel className="font-mono text-[11px] tracking-wider uppercase text-muted/80">
        Data Management
      </SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => (
          <NavCollapsibleItem key={item.title} item={item} pathname={pathname} />
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}
