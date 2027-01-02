export default {
	accessibility_alt: (line: number) => `Line ${line}: An image has no alt text`,
	accessibility_alt_repair: 'Describe the image between the brackets. Leave them empty only for decoration.',
	accessibility_check: 'Check accessibility',
	accessibility_found: (count: number) =>
		count ? `${count} ${count === 1 ? 'problem' : 'problems'} found` : 'No problems were found by these checks',
	accessibility_guide: 'Guide to accessible writing',
	accessibility_heading: (line: number) => `Line ${line}: A heading level is skipped`,
	accessibility_heading_repair: 'Use one level below the heading before it. The page title is level 1.',
	'accessibility_link-empty': (line: number) => `Line ${line}: A link has no text`,
	'accessibility_link-empty_repair': 'Write where the link goes between the brackets.',
	'accessibility_link-vague': (line: number) => `Line ${line}: The link text is vague`,
	'accessibility_link-vague_repair': 'Say where the link goes, in words that make sense on their own.',
	accessibility_no_text: 'There is no text to check',
	accessibility_title: 'Accessibility check',
};
