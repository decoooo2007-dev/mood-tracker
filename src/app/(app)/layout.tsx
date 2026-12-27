import AppLockGate from "@/components/ui/AppLockGate";
import NotificationScheduler from "@/components/ui/NotificationScheduler";

export default function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <AppLockGate>{children}</AppLockGate>
      <NotificationScheduler />
    </>
  );
}
