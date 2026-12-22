<template>
  <header
    class="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/70 md:px-6"
  >
    <SidebarTrigger class="-ms-1.5" />
    <Separator orientation="vertical" class="me-1 data-[orientation=vertical]:h-5 data-[orientation=vertical]:self-center" />
    <div class="ms-auto flex items-center gap-1 sm:gap-2">
      <LiveToggle />
      <RoleSwitcher />
      <LocaleSwitcher />
      <ThemeToggle />
    </div>
  </header>
</template>
