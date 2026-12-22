/** App frame + shared chrome. Feature screens mostly need `ScreenHeader`. */
export { AppShell } from "./AppShell";
export { CreateSheet } from "./CreateSheet";
export { Dock } from "./Dock";
export { ErrorBoundary } from "./ErrorBoundary";
export { InstallPrompt } from "./InstallPrompt";
export { Logo, type LogoProps } from "./Logo";
export { NotFoundPage } from "./NotFoundPage";
export { OfflineBanner } from "./OfflineBanner";
export { ScreenHeader, type BackTarget, type ScreenHeaderProps } from "./ScreenHeader";
export { SideRail } from "./SideRail";
export {
  ALL_NAV_ITEM,
  HOME_NAV_ITEM,
  activeModule,
  dockItems,
  isTopScreen,
  linkTo,
  sectionRoot,
  type DockItem,
  type NavContext,
  type NavItem,
  type NavPath,
  type Tone,
} from "./nav-items";
export { useShellNav, type ShellNav } from "./use-nav-items";
