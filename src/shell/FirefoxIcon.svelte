<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { firefoxIconUrls } from "./firefox-icons";
  export type FirefoxIconName = keyof typeof firefoxIconUrls;

  type Props = Readonly<{
    name: FirefoxIconName;
  }>;

  const { name }: Props = $props();

  const maskImage = $derived(`url("${firefoxIconUrls[name]}")`);
</script>

<span
  aria-hidden="true"
  class="fennevia-firefox-icon"
  data-fennevia-firefox-icon={name}
  style:mask-image={maskImage}
  style:-webkit-mask-image={maskImage}
></span>
