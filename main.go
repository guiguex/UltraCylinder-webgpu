package main

import (
	"embed"
	"log"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver" // ← CORRECT
	"github.com/wailsapp/wails/v2/pkg/options/windows"
)

//go:embed all:public
var assets embed.FS

func main() {
	err := wails.Run(&options.App{
		Title:  "MonApp",
		Width:  1280,
		Height: 800,
		AssetServer: &assetserver.Options{
			Assets: assets, // sert public/index.html à /
		},
		Windows: &windows.Options{
			// Win11 : WebView2 système. Rien à embarquer.
		},
	})
	if err != nil {
		log.Fatal(err)
	}
}
