<template>
  <div class="flex min-h-svh flex-col">
    <header class="flex items-center justify-end gap-1 p-4">
      <LocaleSwitcher />
      <ThemeToggle />
    </header>
    <main id="main" class="flex flex-1 items-center justify-center px-4 pb-16">
      <slot />
    </main>
  </div>
</template>
