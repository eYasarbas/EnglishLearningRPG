const { withAndroidStyles, AndroidConfig } = require("expo/config-plugins");

/** Android puts a light band behind the navigation buttons unless this is off. The app is always dark. */
module.exports = (config) =>
  withAndroidStyles(config, (mod) => {
    const parent = AndroidConfig.Styles.getAppThemeGroup();
    for (const [name, targetApi] of [["android:enforceNavigationBarContrast", "29"], ["android:windowLightNavigationBar", "27"]]) {
      mod.modResults = AndroidConfig.Styles.assignStylesValue(mod.modResults, {
        add: true, parent, name, value: "false", targetApi,
      });
    }
    return mod;
  });
