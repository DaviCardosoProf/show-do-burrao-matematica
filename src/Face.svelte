<script lang="ts">
  import { colors, type Team } from "./game";
  let { team }: { team: Team } = $props();
</script>

<span
  class="face"
  aria-hidden="true"
  style:--team={colors[team.color]}
  style:--col={(team.face % 3) * 50 + "%"}
  style:--lineY={team.face < 3 ? "0%" : "100%"}
></span>
