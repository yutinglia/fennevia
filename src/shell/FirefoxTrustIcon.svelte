<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { trustIconUrls } from "./firefox-icons";
  import type { FirefoxTrustIconState } from "./navigation-labels";

  type Props = Readonly<{
    state: FirefoxTrustIconState;
  }>;

  const { state }: Props = $props();

  const maskImage = $derived(`url("${trustIconUrls[state]}")`);
</script>

<span
  aria-hidden="true"
  class="fennevia-firefox-trust-icon"
  data-fennevia-firefox-trust-icon={state}
  style:mask-image={maskImage}
  style:-webkit-mask-image={maskImage}
></span>
