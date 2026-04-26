#!/bin/bash
cd /data/data/com.termux/files/home/order-booker
export EXPO_TOKEN=9rCanH6OfzY0B5TZHMX0onyKGfa5X2_w6tYkv3kN
export EAS_NO_VCS=1
export EAS_SKIP_AUTO_FINGERPRINT=1
eas build -p android --profile preview --non-interactive
