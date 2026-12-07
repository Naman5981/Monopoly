<!--
  From Uiverse.io by nathAd17 - https://uiverse.io/nathAd17/heavy-warthog-57
  MIT License, Copyright (c) nathAd17 (nathan ady)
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
  {onclick}
  class="wt-push-btn wt-push-btn--{variant} {sizeClass} {fullWidth ? 'is-full' : ''} {className} {frontClass}"
>
  <span class="wt-push-content">
    {@render children?.()}
  </span>
</button>
