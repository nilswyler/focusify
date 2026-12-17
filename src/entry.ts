if (location.hash === "#audio") {
  import("./audio/player")
    .then((m) => m.start())
    .catch((error) => {
      console.error(error)
      window.focusify.report("error")
    })
} else void import("./ui/app")
