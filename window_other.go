//go:build !windows

package main

func showWindow(url string) bool { return false }

func windowAction(what string) {}
