/* One browser choice for every test: Edge by default, NERO_BROWSER=chromium for
 * Playwright's own build, NERO_CHROMIUM_PATH for a browser already installed. */
const {chromium}=require("playwright-core");
exports.launch=()=>{
  const own=process.env.NERO_CHROMIUM_PATH,choice=process.env.NERO_BROWSER||"msedge";
  return chromium.launch({headless:true,...(own?{executablePath:own,args:["--no-sandbox"]}:choice==="chromium"?{}:{channel:choice})});
};
