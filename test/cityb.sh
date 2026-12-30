cd /home/claude/bharat && npx esbuild test/city-view.js --bundle --outfile=test/out/site/city.js --log-level=warning && timeout 250 node test/city.cjs "$@"
