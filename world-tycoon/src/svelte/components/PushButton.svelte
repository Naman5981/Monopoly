<!--
  From Uiverse.io by adamgiebl - https://uiverse.io/adamgiebl/silent-kangaroo-86
  MIT License, Copyright (c) adamgiebl (Adam Giebl)
-->
<script>
  let {
    id = undefined,
    type = 'button',
    variant = 'green',
    size = 'md',
    fullWidth = false,
    disabled = false,
    ariaDisabled = undefined,
    title = undefined,
    ariaLabel = undefined,
    ariaDescribedBy = undefined,
    className = '',
    frontClass = '',
    onclick = undefined,
    children
  } = $props();

  const sizeClass = $derived(size === 'lg' ? 'is-lg' : (size === 'sm' ? 'is-sm' : ''));
</script>

<button
  {id}
  {type}
  {disabled}
  aria-disabled={ariaDisabled}
  {title}
  aria-label={ariaLabel}
  aria-describedby={ariaDescribedBy}
  {onclick}
  class="wt-push-btn wt-push-btn--{variant} {sizeClass} {fullWidth ? 'is-full' : ''} {className} {frontClass}"
>
  <span class="wt-push-content">
    {@render children?.()}
  </span>
</button>
