/**
 * Backwards-compatible barrel — new code should import from
 * "@/components/ui" (or the focused module directly).
 * The former 541-line monolith now lives in Button/Card/Page/Form/
 * Badge/Feedback/Overlays/Icon/cn.
 */
export { cn } from "./cn";
export { ActionIcon, Icon, type IconName } from "./Icon";
export {
  Button,
  buttonClassName,
  IconButton,
  IconLink,
  iconButtonClassName,
  type ButtonVariant,
  type ButtonSize,
} from "./Button";
export { ActionMenu, type ActionMenuItem } from "./ActionMenu";
export { ScheduleDayPicker } from "./ScheduleDayPicker";
export { Card, StatCard } from "./Card";
export { PageHeader, PageShell, StatGrid, Toolbar, FormGrid, CardFooter, SplitLayout } from "./Page";
export { Badge, ProgressBar, statusTone } from "./Badge";
export { Field, Input, Select, Textarea, SearchInput, controlClass } from "./Form";
export { Modal, Tabs, Pagination } from "./Overlays";
export {
  Spinner,
  Skeleton,
  LoadingSkeleton,
  PageLoading,
  EmptyState,
  ErrorState,
  DetailRow,
  SectionTitle,
} from "./Feedback";
