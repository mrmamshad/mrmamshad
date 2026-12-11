# GitHub প্রোফাইলে বসানোর ধাপ

১. github.com/new এ যাও। Repository name ঠিক `mrmamshad` দাও, Public রাখো, "Add a README file" টিক দাও, তারপর Create repository।

২. নতুন repo তে "Add file → Upload files" চাপো। এই ফোল্ডার থেকে `README.md`, `assets` ফোল্ডার আর `scripts` ফোল্ডার টেনে ছেড়ে দাও। পুরোনো README.md বদলে যাবে। Commit changes চাপো।

৩. workflow ফাইলটা আলাদা করে বানাও, কারণ `.github` ফোল্ডার অনেক সময় আপলোডে বাদ পড়ে: "Add file → Create new file", নাম দাও `.github/workflows/profile-stats.yml`, ভেতরে `profile-stats.yml` এর পুরো লেখা পেস্ট করো, Commit।

৪. টোকেন বানাও: GitHub Settings → Developer settings → Personal access tokens → Tokens (classic) → Generate new token (classic)। Scope এ `repo` আর `read:user` টিক দাও। Expiration এ ১ বছর বা No expiration। টোকেনটা কপি করো।

৫. `mrmamshad` repo → Settings → Secrets and variables → Actions → New repository secret। Name: `GH_STATS_TOKEN`, Secret: কপি করা টোকেন। Add secret।

৬. প্রাইভেট কাজের হিসাব দেখাতে চাইলে নিজের প্রোফাইলে contribution গ্রাফের ওপরে "Contribution settings" থেকে "Private contributions" চালু করো।

৭. repo এর Actions ট্যাবে যাও → "Update profile stats" → Run workflow। এক মিনিটের মতো পরে `assets/activity.svg` তোমার আসল সংখ্যা দিয়ে বদলে যাবে। এরপর থেকে প্রতিদিন সকালে নিজে থেকে আপডেট হবে।

নোট: এখনকার `activity.svg` তে নমুনা সংখ্যা আছে, ৭ নম্বর ধাপের পর আসল সংখ্যা আসবে।
