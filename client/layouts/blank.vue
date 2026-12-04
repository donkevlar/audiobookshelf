<template>
  <div class="text-white max-h-screen h-screen overflow-hidden bg-bg">
    <Nuxt />
  </div>
</template>

<script>
export default {
  mounted() {
    document.body.classList.remove('app-bar', 'app-bar-and-toolbar')
    document.body.classList.add('no-bars')
    if (!this.$store.state.serverSettings && this.$route.name !== 'login') {
      this.$axios
        .$get('/status')
        .then((data) => {
          if (data?.branding) {
            this.$store.commit('setBranding', data.branding)
          }
        })
        .catch(() => {})
    }
  }
}
</script>