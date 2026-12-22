# Fails unless positions arrived in the window that started at $1, once 10 s have passed since then.
n=$(awk -v from="$(($1 + 10))" '$1 >= from && /latitude/' probe.log | wc -l | tr -d ' ')
echo "== $2: $n positions"; [ "$n" -ge "${3:-2}" ]
